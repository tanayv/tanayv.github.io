import React from 'react'
import { Link } from 'gatsby'

import Layout from '../components/layout'

import Bio from '../components/bio/bio';

const IndexPage = ({data}) => {
  const {edges: posts} = data.allMarkdownRemark;

  return(
  <Layout>
    <div>
      <Bio></Bio>
      
    </div>
  </Layout>
  )
}

export const query = graphql`
  query IndexQuery {
    allMarkdownRemark {
      totalCount
      edges {
        node {
          id
          frontmatter {
            title
            date(formatString: "MMMM DD, YYYY")
            path
          }
        }
      }
    }
  }
`;


export default IndexPage
